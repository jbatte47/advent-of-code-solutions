(ns aoc.day-03
  (:require
   [clojure.string :as str]))

(defn- char-indices [target-char s]
  (keep-indexed
   (fn [idx c] (when (= c target-char) idx))
   s))

(defn part-1 [raw-input]
  (let [lines (str/split-lines raw-input)
        tree-map (->> lines (map (partial char-indices \#)))
        tree-corners (->> tree-map (mapv set))]
    (-> (mapcat (fn [[r-index row]]
                  (for [l-tree row
                        r-tree row
                        :when (< l-tree r-tree)
                        :let [s-length (- r-tree l-tree)
                              b-row (+ r-index s-length)
                              has-bl-corner (contains? (get tree-corners b-row #{}) l-tree)
                              has-br-corner (contains? (get tree-corners b-row #{}) r-tree)]
                        :when (and has-bl-corner has-br-corner)]
                    1))
                (map-indexed vector tree-map))
        count)))

(defn part-2 [raw-input]
  (let [lines (str/split-lines raw-input)
        tree-lines (->> lines (mapv #(vec (char-indices \# %))))
        tree-map (vec (for [[line-idx line] (map-indexed vector tree-lines)
                            tree line]
                        [line-idx tree]))
        all-trees (set tree-map)]
    (-> (for [i (range (count tree-map))
              j (range (inc i) (count tree-map))
              :let [point-a (tree-map i)
                    point-b (tree-map j)
                    delta (->> (mapv - point-b point-a)
                               reverse
                               (mapv * [-1 1]))
                    point-c (mapv + point-a delta)
                    point-d (mapv + point-b delta)]
              :when (and (contains? all-trees point-c) (contains? all-trees point-d))]
          (vec (sort [point-a point-b point-c point-d])))
        set
        count)))
